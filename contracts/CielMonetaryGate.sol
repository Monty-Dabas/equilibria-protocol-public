// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Fixed, bounded engineering profile. No oracle or economic source authenticity.
library CielMonetaryGate {
    struct Packet {
        uint8 mask; // registered rows: 1=(1,1), 2=(1,0), 4=(0,1)
        int32[3] readings;
        uint32[3] errors;
        int32[4] routeA; // recovered maps in the same calibrated frame
        int32[4] routeB;
        int32[4] returnMap;
        uint32[4] tower0;
        uint32[4] tower1;
        uint32 phase0;
        uint32 phase1;
        int32 winding0;
        int32 winding1;
        bytes32 source;
        bytes32 calibration;
    }
    function _max(int256 a,int256 b) private pure returns(int256){return a>b?a:b;}
    function _min(int256 a,int256 b) private pure returns(int256){return a<b?a:b;}
    function _bounded(int32[4] calldata a) private pure {
        for(uint i=0;i<4;i++)require(a[i]>=-1000000&&a[i]<=1000000,"Map bound");
    }
    function interval(Packet calldata z) internal pure returns(int32 lower,int32 upper){
        require(z.source!=bytes32(0)&&z.calibration!=bytes32(0),"Missing provenance");
        require(z.mask==3||z.mask==5||z.mask==6||z.mask==7,"Blind target");
        for(uint i=0;i<3;i++){
            if((z.mask&uint8(uint256(1)<<i))==0)require(z.readings[i]==0&&z.errors[i]==0,"Unused observation");
            else require(z.readings[i]>=0&&z.readings[i]<=(i==0?int32(20000):int32(10000))&&z.errors[i]<=10000,"Observation bound");
        }
        int256 s=z.readings[0];int256 a=z.readings[1];int256 b=z.readings[2];
        if(z.mask==3)b=s-a;else if(z.mask==5)a=s-b;else if(z.mask==6)s=a+b;
        require(a>=0&&b>=0&&a<=10000&&b<=10000&&s==a+b,"Evidence conflict");
        int256 p=a-b;int256 radius=30000;
        int256 e0=int256(uint256(z.errors[0]));int256 e1=int256(uint256(z.errors[1]));int256 e2=int256(uint256(z.errors[2]));
        if((z.mask&3)==3)radius=_min(radius,e0+2*e1);
        if((z.mask&5)==5)radius=_min(radius,e0+2*e2);
        if((z.mask&6)==6)radius=_min(radius,e1+e2);
        lower=int32(_max(-10000,p-radius));upper=int32(_min(10000,p+radius));
        _bounded(z.routeA);_bounded(z.routeB);_bounded(z.returnMap);
        require(int256(z.routeA[0])*z.routeA[3]-int256(z.routeA[1])*z.routeA[2]!=0,"Singular route");
        for(uint i=0;i<4;i++)require(z.routeA[i]==z.routeB[i],"EMK route defect");
        require(z.returnMap[1]==z.returnMap[2],"Non-self-adjoint return");
        require(z.returnMap[1]==0,"Hidden second-return defect");
        _tower(z.tower0,z.tower1);
        require(z.phase0<1000000&&z.phase0==z.phase1&&z.winding0==z.winding1,"Lifted sector changed");
    }
    function _tower(uint32[4] calldata a,uint32[4] calldata b) private pure{
        for(uint i=0;i<4;i++)require(a[i]>0&&a[i]<=1000000&&b[i]>0&&b[i]<=1000000,"Tower bound");
        for(uint i=1;i<3;i++){
            require(uint256(a[i+1])*a[0]==(2*i+1)*uint256(a[1])*a[i],"Lambda reference defect");
            require(uint256(b[i+1])*b[0]==(2*i+1)*uint256(b[1])*b[i],"Lambda current defect");
        }
        require(uint256(b[1])*a[0]*a[0]*a[0]==uint256(a[1])*b[0]*b[0]*b[0],"Lambda lifted ratio");
    }
}
